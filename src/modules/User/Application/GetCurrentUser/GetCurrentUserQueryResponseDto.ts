export interface GetCurrentUserQueryResponseDto {
  readonly id: string
  readonly name: string
  readonly username: string
  readonly role: string
  readonly imageUrl: string | null
}
