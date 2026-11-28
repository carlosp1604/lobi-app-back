import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class CreateUserProfileBodyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  username: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  name: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  requestedRole: string
}
