import { IsEmail, IsIn } from 'class-validator';

export class AssignAdminRoleDto {
  @IsEmail()
  email: string;

  @IsIn(['SUPER_ADMIN', 'ADMIN', 'STORE_MANAGER'])
  role: string;
}
