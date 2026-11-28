import {
  IsNotEmpty,
  IsString,
  MaxLength,
  Validate,
} from "class-validator";

import { ApiProperty } from "@nestjs/swagger";

import { NicePassword } from "../../validators/password.validator";

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;

  @ApiProperty()
  @Validate(NicePassword)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  password: string;
}
