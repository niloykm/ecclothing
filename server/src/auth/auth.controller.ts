import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthService } from "./auth.service";
import { AuthenticatedRequest, JwtAuthGuard } from "./auth.guard";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("sign-up")
  async signUp(
    @Body()
    body: {
      email: string;
      password: string;
      passwordConfirm?: string;
      firstName?: string;
      lastName?: string;
    }
  ) {
    return this.authService.signUp(body);
  }

  @Post("sign-in")
  async signIn(@Body() body: { email: string; password: string }) {
    return this.authService.signIn(body);
  }

  @Post("sign-out")
  async signOut(@Headers("authorization") authorization?: string) {
    const match =
      typeof authorization === "string"
        ? authorization.match(/^Bearer\s+(.+)$/i)
        : null;
    return this.authService.signOut(match ? match[1].trim() : undefined);
  }

  @Get("session")
  @UseGuards(JwtAuthGuard)
  async session(@Req() req: AuthenticatedRequest) {
    return this.authService.getSession(req.user!, req.authToken!);
  }

  @Get("validate")
  @UseGuards(JwtAuthGuard)
  async validate(@Req() req: AuthenticatedRequest) {
    return this.authService.getSession(req.user!, req.authToken!);
  }
}
