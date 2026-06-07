import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity';

@Injectable()
export class InitialAdminService implements OnApplicationBootstrap {
  private readonly logger = new Logger(InitialAdminService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const existingAdmin = await this.usersRepository.findOneBy({
      role: UserRole.ADMIN,
    });

    if (existingAdmin) {
      return;
    }

    const username = this.configService.getOrThrow<string>(
      'INITIAL_ADMIN_USERNAME',
    );
    const password = this.configService.getOrThrow<string>(
      'INITIAL_ADMIN_PASSWORD',
    );
    const fullName = this.configService.getOrThrow<string>(
      'INITIAL_ADMIN_FULL_NAME',
    );

    const existingUser = await this.usersRepository.findOneBy({ username });

    if (existingUser) {
      this.logger.warn(
        'Initial admin could not be created because the username is already in use.',
      );
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const admin = this.usersRepository.create({
      username,
      password: hashedPassword,
      fullName,
      role: UserRole.ADMIN,
    });

    await this.usersRepository.save(admin);

    this.logger.log('Initial admin account created.');
  }
}
