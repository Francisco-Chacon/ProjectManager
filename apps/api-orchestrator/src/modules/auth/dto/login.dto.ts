import { IsEmail, IsString } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class LoginDto {
  @ApiProperty({ example: "admin@inverai.local" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "your-password", description: "Account password" })
  @IsString()
  password: string;
}
