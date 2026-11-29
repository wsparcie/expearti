import { IsEmail, IsNotEmpty, IsString, MaxLength } from "class-validator";

import { ApiProperty } from "@nestjs/swagger";

export class ForgotPasswordDto {
  @ApiProperty()
  @IsEmail()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  email: string;
}
