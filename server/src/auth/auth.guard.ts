import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import * as crypto from "crypto";
import { AuthService, TokenPayload } from "./auth.service";

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: TokenPayload;
  authToken?: string;
}

function extractBearerToken(
  headers: Record<string, string | string[] | undefined>
): string | null {
  const authHeader = headers?.authorization || headers?.Authorization;
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || typeof raw !== "string") return null;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req.headers || {});
    if (!token) {
      throw new UnauthorizedException("Authentication token is required");
    }
    const payload = this.authService.verifyToken(token);
    req.user = payload;
    req.authToken = token;
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const configuredKey = process.env.ADMIN_API_KEY;
    const headerKeyRaw = req.headers?.["x-admin-api-key"];
    const headerKey = Array.isArray(headerKeyRaw)
      ? headerKeyRaw[0]
      : headerKeyRaw;

    if (
      configuredKey &&
      typeof headerKey === "string" &&
      headerKey.length > 0
    ) {
      const a = Buffer.from(headerKey, "utf8");
      const b = Buffer.from(configuredKey, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    }

    if (req.user?.role === "admin") {
      return true;
    }

    throw new ForbiddenException("Admin privileges required");
  }
}
