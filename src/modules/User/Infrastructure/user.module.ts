import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { EntityManager } from 'typeorm'
import { TypeOrmModule } from '@nestjs/typeorm'
import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { UserEntity } from '~/src/modules/User/Infrastructure/Entities/user.entity'
import { UserController } from '~/src/modules/User/Infrastructure/user.controller'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { LoggerFactoryInterface } from '~/src/modules/Shared/Domain/LoggerFactoryInterface'
import { UserRepositoryInterface } from '~/src/modules/User/Domain/UserRepositoryInterface'
import { TYPEORM_MANAGER_RESOLVER, UNIT_OF_WORK } from '~/src/db/config/typeorm.tokens'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { CLOCK_SERVICE, ID_GENERATOR } from '~/src/modules/Shared/Infrastructure/shared.tokens'
import { LOGGER_FACTORY, LoggerModule } from '~/src/modules/Shared/Infrastructure/logger.module'
import { IdGeneratorServiceInterface } from '~/src/modules/Shared/Domain/IdGeneratorServiceInterface'
import { PostgresqlUserRepository } from '~/src/modules/User/Infrastructure/PostgreSqlUserRepository'
import { ProfileRepositoryInterface } from '~/src/modules/User/Domain/Profile/ProfileRepositoryInterface'
import { UserFinderInterface } from '~/src/modules/User/Application/GetUserProfile/UserFinderInterface'
import { PostgreSqlUserFinder } from '~/src/modules/User/Infrastructure/Queries/PostgreSqlUserFinder'
import { OwnerProfileEntity } from '~/src/modules/User/Infrastructure/Entities/Profiles/owner-profile.entity'
import { PostgreSqlProfileRepository } from '~/src/modules/User/Infrastructure/Profile/PostgreSqlProfileRepository'
import { GetCurrentUserQueryHandler } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryHandler'
import { SportsmanProfileEntity } from '~/src/modules/User/Infrastructure/Entities/Profiles/sportsman-profile.entity'
import { PostgreSqlCurrentUserFinder } from '~/src/modules/User/Infrastructure/Queries/PostgreSqlCurrentUserFinder'
import { CurrentUserFinderInterface } from '~/src/modules/User/Application/GetCurrentUser/CurrentUserFinderInterface'
import { CreateUserProfileCommandHandler } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandHandler'
import { GetUserProfileByUsernameQueryHandler } from '~/src/modules/User/Application/GetUserProfile/GetUserProfileByUsernameQueryHandler'
import {
  CREATE_USER_PROFILE_COMMAND_HANDLER,
  CURRENT_USER_FINDER,
  GET_CURRENT_USER_QUERY_HANDLER,
  GET_USER_PROFILE_BY_USERNAME_QUERY_HANDLER,
  USER_FINDER,
  USER_PROFILE_REPOSITORY,
  USER_REPOSITORY,
} from '~/src/modules/User/Infrastructure/user.tokens'

@Module({
  imports: [ConfigModule, LoggerModule, TypeOrmModule.forFeature([UserEntity, SportsmanProfileEntity, OwnerProfileEntity])],
  controllers: [UserController],
  providers: [
    {
      provide: USER_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgresqlUserRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: USER_PROFILE_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgreSqlProfileRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: USER_FINDER,
      useFactory: (entityManager: EntityManager) => {
        return new PostgreSqlUserFinder(entityManager)
      },
      inject: [EntityManager],
    },
    {
      provide: CURRENT_USER_FINDER,
      useFactory: (entityManager: EntityManager) => {
        return new PostgreSqlCurrentUserFinder(entityManager)
      },
      inject: [EntityManager],
    },
    {
      provide: GET_USER_PROFILE_BY_USERNAME_QUERY_HANDLER,
      useFactory: (userFinder: UserFinderInterface) => {
        return new GetUserProfileByUsernameQueryHandler(userFinder)
      },
      inject: [USER_FINDER],
    },
    {
      provide: GET_CURRENT_USER_QUERY_HANDLER,
      useFactory: (currentUserFinder: CurrentUserFinderInterface) => {
        return new GetCurrentUserQueryHandler(currentUserFinder)
      },
      inject: [CURRENT_USER_FINDER],
    },
    {
      provide: CREATE_USER_PROFILE_COMMAND_HANDLER,
      useFactory: (
        userRepository: UserRepositoryInterface,
        profileRepository: ProfileRepositoryInterface,
        clockService: ClockServiceInterface,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
        idGenerator: IdGeneratorServiceInterface,
      ) => {
        return new CreateUserProfileCommandHandler(
          userRepository,
          profileRepository,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(CreateUserProfileCommandHandler.name),
          idGenerator,
        )
      },
      inject: [USER_REPOSITORY, USER_PROFILE_REPOSITORY, CLOCK_SERVICE, UNIT_OF_WORK, LOGGER_FACTORY, ID_GENERATOR],
    },
  ],
  exports: [GET_USER_PROFILE_BY_USERNAME_QUERY_HANDLER, GET_CURRENT_USER_QUERY_HANDLER, CREATE_USER_PROFILE_COMMAND_HANDLER],
})
export class UserModule {}
