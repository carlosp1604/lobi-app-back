export interface RefreshSessionApplicationResponseDto {
  readonly accessToken: string
  readonly refreshToken: string
  readonly sessionId: string
  readonly accessTokenExpiresAt: Date
  readonly refreshTokenExpiresAt: Date
}
