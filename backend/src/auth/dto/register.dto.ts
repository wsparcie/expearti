import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
} from "class-validator";

import { ApiPropertyOptional } from "@nestjs/swagger";

import { NiceText } from "../../validators/text.validator";
import { NicePassword } from "../../validators/password.validator";
import { LoginDto } from "./login.dto";

export class RegisterDto extends LoginDto {
  @NicePassword()
  @IsString()
  @MaxLength(255)
  @IsNotEmpty()
  declare password: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsNotEmpty()
  username?: string;

  @Validate(NiceText)
  @IsOptional()
  @IsString()
  note?: string;
}
