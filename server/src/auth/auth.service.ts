import {
  Injectable,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from "@nestjs/common";
import * as crypto from "crypto";
import { AppDataSource } from "../data-source";
import { User, UserRole } from "../entities/user.entity";

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  jti: string;
  iat: number;
  exp: number;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

@Injectable()
export class AuthService {
  private readonly secret: string;
  private readonly revokedTokens = new Set<string>();

  constructor() {
    const envSecret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
    if (!envSecret && process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET or JWT_SECRET must be set in production");
    }
    // Non-production ephemeral fallback generated at startup (never hardcoded).
    this.secret = envSecret || crypto.randomBytes(32).toString("hex");
  }

  private get userRepo() {
    if (!AppDataSource) throw new Error("DataSource not initialized");
    return AppDataSource.getRepository(User);
  }

  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const parts = stored.split(":");
    if (parts.length !== 2) return false;
    const [salt, hashHex] = parts;
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  }

  private base64UrlEncode(input: Buffer | string): string {
    const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
    return buf
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  }

  private base64UrlDecode(input: string): Buffer {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    return Buffer.from(padded + "=".repeat(padLen), "base64");
  }

  private signToken(user: User): { token: string; expiresAt: string } {
    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const header = this.base64UrlEncode(
      JSON.stringify({ alg: "HS256", typ: "JWT" })
    );
    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti: crypto.randomBytes(16).toString("hex"),
      iat: now,
      exp,
    };
    const body = this.base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${header}.${body}`;
    const signature = this.base64UrlEncode(
      crypto.createHmac("sha256", this.secret).update(signingInput).digest()
    );
    return {
      token: `${signingInput}.${signature}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  private sanitizeUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName ?? undefined,
      lastName: user.lastName ?? undefined,
      role: user.role,
      createdAt: user.createdAt?.toISOString(),
      updatedAt: user.updatedAt?.toISOString(),
    };
  }

  verifyToken(token: string): TokenPayload {
    if (!token || typeof token !== "string") {
      throw new UnauthorizedException("Missing authentication token");
    }
    if (this.revokedTokens.has(token)) {
      throw new UnauthorizedException("Token has been revoked");
    }

    const parts = token.split(".");
    if (parts.length !== 3) {
      throw new UnauthorizedException("Invalid token format");
    }

    const [header, body, sig] = parts;
    const signingInput = `${header}.${body}`;
    const expectedSig = this.base64UrlEncode(
      crypto.createHmac("sha256", this.secret).update(signingInput).digest()
    );

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      throw new UnauthorizedException("Invalid token signature");
    }

    let payload: TokenPayload;
    try {
      payload = JSON.parse(this.base64UrlDecode(body).toString("utf8"));
    } catch {
      throw new UnauthorizedException("Malformed token payload");
    }

    if (
      !payload ||
      !payload.sub ||
      !payload.exp ||
      this.revokedTokens.has(payload.jti)
    ) {
      throw new UnauthorizedException("Invalid or revoked token");
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      throw new UnauthorizedException("Token has expired");
    }

    return payload;
  }

  async signUp(input: {
    email: string;
    password: string;
    passwordConfirm?: string;
    firstName?: string;
    lastName?: string;
  }) {
    const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input?.password === "string" ? input.password : "";

    if (!email || !email.includes("@")) {
      throw new BadRequestException({
        code: "INVALID_EMAIL",
        message: "A valid email address is required",
        field: "email",
      });
    }
    if (password.length < 8) {
      throw new BadRequestException({
        code: "WEAK_PASSWORD",
        message: "Password must be at least 8 characters",
        field: "password",
      });
    }
    if (
      input.passwordConfirm !== undefined &&
      input.passwordConfirm !== password
    ) {
      throw new BadRequestException({
        code: "PASSWORD_MISMATCH",
        message: "Passwords do not match",
        field: "passwordConfirm",
      });
    }

    const existing = await this.userRepo.findOneBy({ email });
    if (existing) {
      throw new ConflictException({
        code: "EMAIL_EXISTS",
        message: "An account with this email already exists",
        field: "email",
      });
    }

    const user = this.userRepo.create({
      email,
      passwordHash: this.hashPassword(password),
      firstName:
        typeof input.firstName === "string" ? input.firstName.trim() || undefined : undefined,
      lastName:
        typeof input.lastName === "string" ? input.lastName.trim() || undefined : undefined,
      // Always default public registration to standard user role.
      role: "user",
    });

    const saved = await this.userRepo.save(user);
    const { token, expiresAt } = this.signToken(saved);

    return {
      user: this.sanitizeUser(saved),
      token,
      expiresAt,
      isAuthenticated: true,
    };
  }

  async signIn(input: { email: string; password: string }) {
    const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input?.password === "string" ? input.password : "";

    if (!email || !password) {
      throw new BadRequestException({
        code: "INVALID_INPUT",
        message: "Email and password are required",
      });
    }

    const user = await this.userRepo.findOneBy({ email });
    if (!user || !this.verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
      });
    }

    const { token, expiresAt } = this.signToken(user);
    return {
      user: this.sanitizeUser(user),
      token,
      expiresAt,
      isAuthenticated: true,
    };
  }

  signOut(token?: string) {
    if (token) {
      this.revokedTokens.add(token);
      try {
        const parts = token.split(".");
        if (parts.length === 3) {
          const payload = JSON.parse(
            this.base64UrlDecode(parts[1]).toString("utf8")
          );
          if (payload?.jti) this.revokedTokens.add(payload.jti);
        }
      } catch {
        // Ignore malformed token on sign-out
      }
    }
    return { success: true };
  }

  async getSession(payload: TokenPayload, rawToken: string) {
    const user = await this.userRepo.findOneBy({ id: payload.sub });
    if (!user) {
      throw new UnauthorizedException("User session not found");
    }
    return {
      user: this.sanitizeUser(user),
      token: rawToken,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      isAuthenticated: true,
    };
  }
}
