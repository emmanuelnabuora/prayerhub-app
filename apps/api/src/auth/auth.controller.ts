import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, RefreshDto, GoogleSignInDto, ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto } from './dto';
import { clientIp } from '../common/client-ip';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // High enough for a whole church signing up on the same wifi.
  @Throttle({ default: { limit: 40, ttl: 60000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Throttle({ default: { limit: 40, ttl: 60000 } })
  @Post('login')
  login(@Req() req: any, @Body() dto: LoginDto) {
    return this.authService.login(dto, clientIp(req));
  }

  @Post('forgot-password')
  forgotPassword(@Req() req: any, @Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email, clientIp(req));
  }

  @Post('reset-password')
  resetPassword(@Req() req: any, @Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto, clientIp(req));
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.userId, dto);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google')
  googleSignIn(@Body() dto: GoogleSignInDto) {
    return this.authService.googleSignIn(dto.idToken);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(@Req() req: any, @Body() dto: RefreshDto) {
    return this.authService.logout(req.user.userId, dto.refreshToken);
  }
}
