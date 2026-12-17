import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { GoogleOauthGuard } from './gaurds/google-oauth.guard.js';
import { JwtAuthGuard } from './gaurds/jwt-auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Get('google')
  @UseGuards(GoogleOauthGuard)
  googleLogin() {}

  
  @Get('google/callback')
  @UseGuards(GoogleOauthGuard)
  googleCallback(@Req() req: any) {
    return this.authService.oauthLogin(req.user);
  }


  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: any) {
  return req.user; 
}
}