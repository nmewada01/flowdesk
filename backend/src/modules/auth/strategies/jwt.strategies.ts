import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectModel } from '@nestjs/sequelize';
import { UserModel } from '../../users/models/user.model';
import { Role } from '../../roles/models/role.model';
import { Permission } from '../../roles/models/permission.model';
import { JwtPayload } from '../../../common/interface/identity.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectModel(UserModel) private readonly userModel: typeof UserModel,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET as string,
    });
  }

  // Whatever this returns becomes `req.user` in every controller.
  async validate(payload: JwtPayload): Promise<JwtPayload> {
    const user = await this.userModel.findByPk(payload.sub, {
      include: [{ model: Role, include: [Permission] }],
    });
    if (!user?.isActive) {
      throw new UnauthorizedException(
        'Account is disabled or no longer exists',
      );
    }

    const roles = user.roles ?? [];
    return {
      sub: user.userId,
      email: user.email,
      roles: roles.map((role) => role.name),
      permissions: Array.from(
        new Set(
          roles.flatMap((role) =>
            (role.permissions ?? []).map((permission) => permission.name),
          ),
        ),
      ),
    };
  }
}
