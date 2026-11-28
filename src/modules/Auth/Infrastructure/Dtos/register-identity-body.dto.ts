import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class RegisterIdentityBodyDto {
  @IsNotEmpty()
  @IsEmail()
  email: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  token: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string
}
