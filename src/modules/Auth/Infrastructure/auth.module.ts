import { Module } from '@nestjs/common'
import { PostgreSqlIdentityRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlIdentityRepository'
import { LOGGER_FACTORY } from '~/src/modules/Shared/Infrastructure/logger.module'
import { AuthController } from '~/src/modules/Auth/Infrastructure/auth.controller'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import {
  AUTH_DOMAIN_EVENT_FACTORY,
  CLIENT_METADATA_SERVICE,
  CLOSE_USER_SESSION,
  REGISTER_IDENTITY,
  DEVICE_LOCATION_RESOLVER,
  DOMAIN_EVENT_REPOSITORY,
  EMAIL_SENDER_SERVICE,
  GENERATE_TOKENS_SERVICE,
  GENERATE_VERIFICATION_TOKEN,
  GET_USER_SECURITY_DETAILS_QUERY_HANDLER,
  HASHER_SERVICE,
  VERIFICATION_TOKEN_HASHER_SERVICE,
  IP_VALIDATOR,
  LOGIN_USER,
  LOGOUT_USER,
  MAX_SESSIONS_POLICY,
  PASSWORD_HASHER_SERVICE,
  RANDOM_SERVICE,
  REFRESH_SESSION,
  REQUEST_METADATA_EXTRACTOR,
  RESET_USER_PASSWORD,
  TOKEN_GENERATOR,
  UA_PARSER,
  USER_CREDENTIAL_REPOSITORY,
  IDENTITY_REPOSITORY,
  USER_SECURITY_FINDER,
  USER_SESSION_POLICY_MANAGER_SERVICE,
  USER_SESSION_REPOSITORY,
  VALIDATE_VERIFICATION_TOKEN,
  VERIFICATION_TOKEN_REPOSITORY,
  VERIFY_TOKEN_DOMAIN_SERVICE,
} from '~/src/modules/Auth/Infrastructure/auth.tokens'
import { PostgreSqlUserCredentialRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlUserCredentialRepository'
import { PostgreSqlUserSessionRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlUserSessionRepository'
import { PostgreSqlDomainEventRepository } from '~/src/modules/Shared/Infrastructure/PostgreSqlDomainEventRepository'
import { BCryptHasherService } from '~/src/modules/Auth/Infrastructure/Services/BCryptHasherService'
import { JWTokenGeneratorApplicationService } from '~/src/modules/Auth/Infrastructure/Services/JWTokenGeneratorApplicationService'
import { HmacHasherService } from '~/src/modules/Auth/Infrastructure/Services/HmacHasherService'
import { IpAddressIpValidatorService } from '~/src/modules/Shared/Infrastructure/Services/IpAddressIpValidatorService'
import { MaxSessionsPolicy } from '~/src/modules/Auth/Application/Policies/MaxUserSessionPolicy'
import { IdentityRepositoryInterface } from '~/src/modules/Auth/Domain/IdentityRepositoryInterface'
import { UserCredentialRepositoryInterface } from '~/src/modules/Auth/Domain/UserCredentialRepositoryInterface'
import { UserSessionRepositoryInterface } from '~/src/modules/Auth/Domain/UserSessionRepositoryInterface'
import { DomainEventRepositoryInterface } from '~/src/modules/Shared/Domain/DomainEventRepositoryInterface'
import { TokenGeneratorApplicationServiceInterface } from '~/src/modules/Auth/Application/TokenGenerator/TokenGeneratorApplicationServiceInterface'
import { HasherServiceInterface } from '~/src/modules/Auth/Domain/HasherServiceInterface'
import { DeviceLocationResolverServiceInterface } from '~/src/modules/Auth/Domain/DeviceLocationResolverServiceInterface'
import { NodeClockService } from '~/src/modules/Shared/Infrastructure/Services/NodeClockService'
import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { IdGeneratorServiceInterface } from '~/src/modules/Shared/Domain/IdGeneratorServiceInterface'
import { IpValidatorServiceInterface } from '~/src/modules/Shared/Infrastructure/Services/IpValidatorServiceInterface'
import { LoginUser } from '~/src/modules/Auth/Application/LoginUser/LoginUser'
import { CLOCK_SERVICE, ID_GENERATOR } from '~/src/modules/Shared/Infrastructure/shared.tokens'
import { TYPEORM_MANAGER_RESOLVER, UNIT_OF_WORK } from '~/src/db/config/typeorm.tokens'
import { TypeOrmModule } from '@nestjs/typeorm'
import { IdentityEntity } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'
import { UserSessionEntity } from '~/src/modules/Auth/Infrastructure/Entities/user-session.entity'
import { UserCredentialEntity } from '~/src/modules/Auth/Infrastructure/Entities/user-credential.entity'
import { DomainEventEntity } from '~/src/modules/Shared/Infrastructure/Entities/domain-event.entity'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { Env } from '~/src/modules/Shared/Infrastructure/env.schema'
import { GenerateTokensApplicationService } from '~/src/modules/Auth/Application/TokenGenerator/GenerateTokensApplicationService'
import { UserSessionPolicyManagerApplicationService } from '~/src/modules/Auth/Application/UserSessionPolicyManager/UserSessionPolicyManagerApplicationService'
import { RefreshSession } from '~/src/modules/Auth/Application/RefreshSession/RefreshSession'
import { PostgreSqlVerificationTokenRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlVerificationTokenRepository'
import { NodeRandomService } from '~/src/modules/Shared/Infrastructure/Services/NodeRandomService'
import { PostmarkEmailSenderService } from '~/src/modules/Shared/Infrastructure/Services/PostmarkEmailSenderService'
import { ServerClient } from 'postmark'
import { VerificationTokenRepositoryInterface } from '~/src/modules/Auth/Domain/VerificationTokenRepositoryInterface'
import { EmailSenderServiceInterface } from '~/src/modules/Shared/Domain/EmailSenderServiceInterface'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { RandomServiceInterface } from '~/src/modules/Shared/Domain/RandomServiceInterface'
import { GenerateVerificationToken } from '~/src/modules/Auth/Application/GenerateVerificationToken/GenerateVerificationToken'
import { VerificationTokenEntity } from '~/src/modules/Auth/Infrastructure/Entities/verification-token.entity'
import { VerifyTokenService } from '~/src/modules/Auth/Domain/VerifyTokenService'
import { ValidateVerificationToken } from '~/src/modules/Auth/Application/ValidateVerificationToken/ValidateVerificationToken'
import { RegisterIdentity } from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentity'
import { ResetUserPassword } from '~/src/modules/Auth/Application/ResetUserPassword/ResetUserPassword'
import { LoggerFactoryInterface } from '~/src/modules/Shared/Domain/LoggerFactoryInterface'
import { AuthDomainEventFactory } from '~/src/modules/Auth/Domain/AuthDomainEventFactory'
import { LogoutUser } from '~/src/modules/Auth/Application/LogoutUser/LogoutUser'
import { GetUserSecurityDetailsQueryHandler } from '~/src/modules/Auth/Application/GetUserSecurityDetails/GetUserSecurityDetailsQueryHandler'
import { CloseUserSession } from '~/src/modules/Auth/Application/CloseUserSession/CloseUserSession'
import { UaParserJsUserAgentParserService } from '~/src/modules/Shared/Infrastructure/Services/UaParserJsUserAgentParserService'
import { FastifyClientMetadataExtractor } from '~/src/modules/Shared/Infrastructure/Services/FastifyRequestMetadataResolver'
import { UserAgentParserServiceInterface } from '~/src/modules/Shared/Infrastructure/Services/UserAgentParserServiceInterface'
import { ClientMetadataApplicationService } from '~/src/modules/Auth/Application/ClientMetada/ClientMetadataApplicationService'
import { EntityManager } from 'typeorm'
import { PostgreSqlUserSecurityFinder } from '~/src/modules/Auth/Infrastructure/Queries/PostgreSqlUserSecurityFinder'
import { UserSecurityFinderInterface } from '~/src/modules/Auth/Application/GetUserSecurityDetails/UserSecurityFinderInterface'
import { IpGuideLocationResolverService } from '~/src/modules/Auth/Infrastructure/Services/IpguideDeviceLocationResolverService'

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([IdentityEntity, UserSessionEntity, UserCredentialEntity, DomainEventEntity, VerificationTokenEntity]),
  ],
  controllers: [AuthController],
  providers: [
    {
      provide: IDENTITY_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgreSqlIdentityRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: USER_CREDENTIAL_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgreSqlUserCredentialRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: USER_SESSION_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgreSqlUserSessionRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: DOMAIN_EVENT_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgreSqlDomainEventRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: VERIFICATION_TOKEN_REPOSITORY,
      useFactory: (managerResolver: TypeOrmManagerResolver) => {
        return new PostgreSqlVerificationTokenRepository(managerResolver)
      },
      inject: [TYPEORM_MANAGER_RESOLVER],
    },
    {
      provide: PASSWORD_HASHER_SERVICE,
      useFactory: (configService: ConfigService<Env, true>) => {
        return new BCryptHasherService(configService.get('SALT_ROUNDS', { infer: true }))
      },
      inject: [ConfigService],
    },
    {
      provide: TOKEN_GENERATOR,
      useFactory: (configService: ConfigService<Env, true>) => {
        return new JWTokenGeneratorApplicationService(
          configService.get('ACCESS_SECRET', { infer: true }),
          configService.get('ACCESS_ISSUER', { infer: true }),
          configService.get('ACCESS_AUDIENCE', { infer: true }),
        )
      },
      inject: [ConfigService],
    },
    {
      provide: HASHER_SERVICE,
      useFactory: (configService: ConfigService<Env, true>) => {
        return new HmacHasherService(configService.get('HASH_SECRET', { infer: true }))
      },
      inject: [ConfigService],
    },
    {
      // Verification codes are short-lived and protected by attempt limits, so a fast HMAC is enough (bcrypt here enabled DoS)
      provide: VERIFICATION_TOKEN_HASHER_SERVICE,
      useFactory: (configService: ConfigService<Env, true>) => {
        return new HmacHasherService(configService.get('VERIFICATION_TOKEN_HASH_SECRET', { infer: true }))
      },
      inject: [ConfigService],
    },
    {
      provide: DEVICE_LOCATION_RESOLVER,
      useFactory: (loggerFactory: LoggerFactoryInterface) => {
        return new IpGuideLocationResolverService(loggerFactory.createLogger(IpGuideLocationResolverService.name))
      },
      inject: [LOGGER_FACTORY],
    },
    { provide: IP_VALIDATOR, useClass: IpAddressIpValidatorService },
    { provide: UA_PARSER, useClass: UaParserJsUserAgentParserService },
    { provide: REQUEST_METADATA_EXTRACTOR, useClass: FastifyClientMetadataExtractor },
    {
      provide: MAX_SESSIONS_POLICY,
      useFactory: (configService: ConfigService<Env, true>) => {
        return new MaxSessionsPolicy(configService.get('USER_MAX_SESSIONS', { infer: true }))
      },
      inject: [ConfigService],
    },
    {
      provide: GENERATE_TOKENS_SERVICE,
      useFactory: (
        idGeneratorService: IdGeneratorServiceInterface,
        tokenGenerator: TokenGeneratorApplicationServiceInterface,
        hasherService: HasherServiceInterface,
        configService: ConfigService<Env, true>,
      ) => {
        return new GenerateTokensApplicationService(idGeneratorService, tokenGenerator, hasherService, configService)
      },
      inject: [ID_GENERATOR, TOKEN_GENERATOR, HASHER_SERVICE, ConfigService],
    },
    {
      provide: USER_SESSION_POLICY_MANAGER_SERVICE,
      useFactory: (maxSessionsPolicy: MaxSessionsPolicy, loggerFactory: LoggerFactoryInterface) => {
        return new UserSessionPolicyManagerApplicationService(
          maxSessionsPolicy,
          loggerFactory.createLogger(UserSessionPolicyManagerApplicationService.name),
        )
      },
      inject: [MAX_SESSIONS_POLICY, LOGGER_FACTORY],
    },
    {
      provide: RANDOM_SERVICE,
      useClass: NodeRandomService,
    },
    {
      provide: EMAIL_SENDER_SERVICE,
      useFactory: (configService: ConfigService<Env, true>, loggerFactory: LoggerFactoryInterface) => {
        return new PostmarkEmailSenderService(
          new ServerClient(configService.get('EMAIL_API_TOKEN', { infer: true })),
          configService.get('EMAIL_FROM_ADDRESS', { infer: true }),
          configService.get('EMAIL_COMPANY_NAME', { infer: true }),
          configService.get('EMAIL_APP_NAME', { infer: true }),
          loggerFactory.createLogger(PostmarkEmailSenderService.name),
        )
      },
      inject: [ConfigService, LOGGER_FACTORY],
    },
    {
      provide: CLIENT_METADATA_SERVICE,
      useFactory: (
        ipValidator: IpValidatorServiceInterface,
        hasherService: HasherServiceInterface,
        uaParserService: UserAgentParserServiceInterface,
        deviceLocationResolver: DeviceLocationResolverServiceInterface,
        loggerFactory: LoggerFactoryInterface,
      ) => {
        return new ClientMetadataApplicationService(
          ipValidator,
          hasherService,
          uaParserService,
          deviceLocationResolver,
          loggerFactory.createLogger(ClientMetadataApplicationService.name),
        )
      },
      inject: [IP_VALIDATOR, HASHER_SERVICE, UA_PARSER, DEVICE_LOCATION_RESOLVER, LOGGER_FACTORY],
    },
    {
      provide: VERIFY_TOKEN_DOMAIN_SERVICE,
      useFactory: (hasherService: HasherServiceInterface) => {
        return new VerifyTokenService(hasherService)
      },
      inject: [VERIFICATION_TOKEN_HASHER_SERVICE],
    },
    {
      provide: AUTH_DOMAIN_EVENT_FACTORY,
      useFactory: (idGeneratorService: IdGeneratorServiceInterface) => {
        return new AuthDomainEventFactory(idGeneratorService)
      },
      inject: [ID_GENERATOR],
    },
    {
      provide: USER_SECURITY_FINDER,
      useFactory: (entityManager: EntityManager) => {
        return new PostgreSqlUserSecurityFinder(entityManager)
      },
      inject: [EntityManager],
    },
    {
      provide: LOGIN_USER,
      useFactory: (
        identityRepository: IdentityRepositoryInterface,
        credentialRepository: UserCredentialRepositoryInterface,
        sessionRepository: UserSessionRepositoryInterface,
        domainEventRepository: DomainEventRepositoryInterface,
        hasherService: HasherServiceInterface,
        generateTokensService: GenerateTokensApplicationService,
        userSessionManagerService: UserSessionPolicyManagerApplicationService,
        clockService: NodeClockService,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
        authDomainEventFactory: AuthDomainEventFactory,
      ) =>
        new LoginUser(
          identityRepository,
          credentialRepository,
          sessionRepository,
          domainEventRepository,
          hasherService,
          generateTokensService,
          userSessionManagerService,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(LoginUser.name),
          authDomainEventFactory,
        ),
      inject: [
        IDENTITY_REPOSITORY,
        USER_CREDENTIAL_REPOSITORY,
        USER_SESSION_REPOSITORY,
        DOMAIN_EVENT_REPOSITORY,
        PASSWORD_HASHER_SERVICE,
        GENERATE_TOKENS_SERVICE,
        USER_SESSION_POLICY_MANAGER_SERVICE,
        CLOCK_SERVICE,
        UNIT_OF_WORK,
        LOGGER_FACTORY,
        AUTH_DOMAIN_EVENT_FACTORY,
      ],
    },
    {
      provide: REFRESH_SESSION,
      useFactory: (
        identityRepository: IdentityRepositoryInterface,
        sessionRepository: UserSessionRepositoryInterface,
        hasherService: HasherServiceInterface,
        generateTokensService: GenerateTokensApplicationService,
        userSessionManagerService: UserSessionPolicyManagerApplicationService,
        clockService: NodeClockService,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
      ) => {
        return new RefreshSession(
          identityRepository,
          sessionRepository,
          hasherService,
          generateTokensService,
          userSessionManagerService,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(RefreshSession.name),
        )
      },
      inject: [
        IDENTITY_REPOSITORY,
        USER_SESSION_REPOSITORY,
        HASHER_SERVICE,
        GENERATE_TOKENS_SERVICE,
        USER_SESSION_POLICY_MANAGER_SERVICE,
        CLOCK_SERVICE,
        UNIT_OF_WORK,
        LOGGER_FACTORY,
      ],
    },
    {
      provide: GENERATE_VERIFICATION_TOKEN,
      useFactory: (
        verificationTokenRepository: VerificationTokenRepositoryInterface,
        identityRepository: IdentityRepositoryInterface,
        domainEventRepository: DomainEventRepositoryInterface,
        emailSenderService: EmailSenderServiceInterface,
        unitOfWork: UnitOfWork,
        hasherService: HasherServiceInterface,
        clockService: ClockServiceInterface,
        randomService: RandomServiceInterface,
        configService: ConfigService<Env, true>,
        loggerFactory: LoggerFactoryInterface,
        idGeneratorService: IdGeneratorServiceInterface,
        authDomainEventFactory: AuthDomainEventFactory,
      ) => {
        return new GenerateVerificationToken(
          verificationTokenRepository,
          identityRepository,
          domainEventRepository,
          emailSenderService,
          unitOfWork,
          hasherService,
          clockService,
          randomService,
          configService,
          loggerFactory.createLogger(GenerateVerificationToken.name),
          idGeneratorService,
          authDomainEventFactory,
        )
      },
      inject: [
        VERIFICATION_TOKEN_REPOSITORY,
        IDENTITY_REPOSITORY,
        DOMAIN_EVENT_REPOSITORY,
        EMAIL_SENDER_SERVICE,
        UNIT_OF_WORK,
        VERIFICATION_TOKEN_HASHER_SERVICE,
        CLOCK_SERVICE,
        RANDOM_SERVICE,
        ConfigService,
        LOGGER_FACTORY,
        ID_GENERATOR,
        AUTH_DOMAIN_EVENT_FACTORY,
      ],
    },
    {
      provide: VALIDATE_VERIFICATION_TOKEN,
      useFactory: (
        verificationTokenRepository: VerificationTokenRepositoryInterface,
        verifyTokenService: VerifyTokenService,
        clockService: ClockServiceInterface,
        loggerFactory: LoggerFactoryInterface,
      ) => {
        return new ValidateVerificationToken(
          verificationTokenRepository,
          verifyTokenService,
          clockService,
          loggerFactory.createLogger(ValidateVerificationToken.name),
        )
      },
      inject: [VERIFICATION_TOKEN_REPOSITORY, VERIFY_TOKEN_DOMAIN_SERVICE, CLOCK_SERVICE, LOGGER_FACTORY],
    },
    {
      provide: REGISTER_IDENTITY,
      useFactory: (
        identityRepository: IdentityRepositoryInterface,
        credentialRepository: UserCredentialRepositoryInterface,
        verificationTokenRepository: VerificationTokenRepositoryInterface,
        domainEventRepository: DomainEventRepositoryInterface,
        verifyTokenService: VerifyTokenService,
        hasherService: HasherServiceInterface,
        clockService: NodeClockService,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
        idGeneratorService: IdGeneratorServiceInterface,
        authDomainEventFactory: AuthDomainEventFactory,
      ) =>
        new RegisterIdentity(
          identityRepository,
          credentialRepository,
          verificationTokenRepository,
          domainEventRepository,
          verifyTokenService,
          hasherService,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(RegisterIdentity.name),
          idGeneratorService,
          authDomainEventFactory,
        ),
      inject: [
        IDENTITY_REPOSITORY,
        USER_CREDENTIAL_REPOSITORY,
        VERIFICATION_TOKEN_REPOSITORY,
        DOMAIN_EVENT_REPOSITORY,
        VERIFY_TOKEN_DOMAIN_SERVICE,
        PASSWORD_HASHER_SERVICE,
        CLOCK_SERVICE,
        UNIT_OF_WORK,
        LOGGER_FACTORY,
        ID_GENERATOR,
        AUTH_DOMAIN_EVENT_FACTORY,
      ],
    },
    {
      provide: RESET_USER_PASSWORD,
      useFactory: (
        identityRepository: IdentityRepositoryInterface,
        credentialRepository: UserCredentialRepositoryInterface,
        sessionRepository: UserSessionRepositoryInterface,
        verificationTokenRepository: VerificationTokenRepositoryInterface,
        domainEventRepository: DomainEventRepositoryInterface,
        verifyTokenService: VerifyTokenService,
        hasherService: HasherServiceInterface,
        clockService: NodeClockService,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
        authDomainEventFactory: AuthDomainEventFactory,
      ) =>
        new ResetUserPassword(
          identityRepository,
          credentialRepository,
          sessionRepository,
          verificationTokenRepository,
          domainEventRepository,
          verifyTokenService,
          hasherService,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(ResetUserPassword.name),
          authDomainEventFactory,
        ),
      inject: [
        IDENTITY_REPOSITORY,
        USER_CREDENTIAL_REPOSITORY,
        USER_SESSION_REPOSITORY,
        VERIFICATION_TOKEN_REPOSITORY,
        DOMAIN_EVENT_REPOSITORY,
        VERIFY_TOKEN_DOMAIN_SERVICE,
        PASSWORD_HASHER_SERVICE,
        CLOCK_SERVICE,
        UNIT_OF_WORK,
        LOGGER_FACTORY,
        AUTH_DOMAIN_EVENT_FACTORY,
      ],
    },
    {
      provide: LOGOUT_USER,
      useFactory: (
        identityRepository: IdentityRepositoryInterface,
        sessionRepository: UserSessionRepositoryInterface,
        clockService: ClockServiceInterface,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
      ) => {
        return new LogoutUser(
          identityRepository,
          sessionRepository,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(LogoutUser.name),
        )
      },
      inject: [IDENTITY_REPOSITORY, USER_SESSION_REPOSITORY, CLOCK_SERVICE, UNIT_OF_WORK, LOGGER_FACTORY],
    },
    {
      provide: CLOSE_USER_SESSION,
      useFactory: (
        identityRepository: IdentityRepositoryInterface,
        sessionRepository: UserSessionRepositoryInterface,
        domainEventRepository: DomainEventRepositoryInterface,
        clockService: ClockServiceInterface,
        unitOfWork: UnitOfWork,
        loggerFactory: LoggerFactoryInterface,
        authDomainEventFactory: AuthDomainEventFactory,
      ) => {
        return new CloseUserSession(
          identityRepository,
          sessionRepository,
          domainEventRepository,
          clockService,
          unitOfWork,
          loggerFactory.createLogger(CloseUserSession.name),
          authDomainEventFactory,
        )
      },
      inject: [
        IDENTITY_REPOSITORY,
        USER_SESSION_REPOSITORY,
        DOMAIN_EVENT_REPOSITORY,
        CLOCK_SERVICE,
        UNIT_OF_WORK,
        LOGGER_FACTORY,
        AUTH_DOMAIN_EVENT_FACTORY,
      ],
    },
    {
      provide: GET_USER_SECURITY_DETAILS_QUERY_HANDLER,
      useFactory: (userSecurityFinder: UserSecurityFinderInterface, clockService: ClockServiceInterface) => {
        return new GetUserSecurityDetailsQueryHandler(userSecurityFinder, clockService)
      },
      inject: [USER_SECURITY_FINDER, CLOCK_SERVICE],
    },
  ],
  exports: [
    LOGIN_USER,
    REFRESH_SESSION,
    GENERATE_VERIFICATION_TOKEN,
    VALIDATE_VERIFICATION_TOKEN,
    REGISTER_IDENTITY,
    RESET_USER_PASSWORD,
    LOGOUT_USER,
    GET_USER_SECURITY_DETAILS_QUERY_HANDLER,
    CLIENT_METADATA_SERVICE,
    REQUEST_METADATA_EXTRACTOR,
    CLOSE_USER_SESSION,
    TypeOrmModule,
  ],
})
export class AuthModule {}
