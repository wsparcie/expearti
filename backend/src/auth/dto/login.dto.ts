import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
} from "class-validator";

import { ApiProperty } from "@nestjs/swagger";


export class LoginDto {
  @ApiProperty()
  @IsEmail()
  @IsString()
  @MaxLength(200)
  @IsNotEmpty()
  email: string;

  @ApiProperty()
  @IsString()
  @MaxLength(255)
  @IsNotEmpty()
  password: string;
}
