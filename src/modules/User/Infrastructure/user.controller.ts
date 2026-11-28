import type { JwtPayload } from '~/src/modules/Auth/Infrastructure/jwt-payload.schema'
import { StringFormatter } from '~/src/modules/Shared/Domain/StringFormatter'
import { UNAUTHORIZED_ACCESS } from '~/src/modules/Shared/Infrastructure/ApiCodes'
import { LOGGER_FACTORY } from '~/src/modules/Shared/Infrastructure/logger.module'
import { AccessTokenGuard } from '~/src/modules/Auth/Infrastructure/Guards/access-token.guard'
import { AccessToken } from '~/src/modules/Auth/Infrastructure/Decorators/access-token.decorator'
import type { LoggerServiceInterface } from '~/src/modules/Shared/Domain/LoggerServiceInterface'
import type { LoggerFactoryInterface } from '~/src/modules/Shared/Domain/LoggerFactoryInterface'
import { CreateUserProfileBodyDto } from '~/src/modules/User/Infrastructure/Dtos/create-user-profile-body.dto'
import { GetCurrentUserQuery } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQuery'
import { GetCurrentUserQueryError } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryError'
import { GetCurrentUserQueryHandler } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryHandler'
import { CreateUserProfileCommand } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommand'
import { CreateUserProfileCommandError } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandError'
import { CreateUserProfileCommandHandler } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandHandler'
import { GetUserProfileByUsernameQuery } from '~/src/modules/User/Application/GetUserProfile/GetUserProfileByUsernameQuery'
import { GetUserProfileByUsernameQueryError } from '~/src/modules/User/Application/GetUserProfile/GetUserProfileByUsernameQueryError'
import { GetUserProfileByUsernameQueryHandler } from '~/src/modules/User/Application/GetUserProfile/GetUserProfileByUsernameQueryHandler'
import {
  CREATE_USER_PROFILE_COMMAND_HANDLER,
  GET_CURRENT_USER_QUERY_HANDLER,
  GET_USER_PROFILE_BY_USERNAME_QUERY_HANDLER,
} from '~/src/modules/User/Infrastructure/user.tokens'
import {
  CREATE_USER_PROFILE_ALREADY_EXISTS,
  CREATE_USER_PROFILE_DUPLICATED_DATA,
  CREATE_USER_PROFILE_INVALID_INPUT,
  GET_CURRENT_USER_USER_NOT_FOUND,
  GET_USER_PROFILE_BY_USERNAME_INVALID_USERNAME,
  GET_USER_PROFILE_BY_USERNAME_USER_NOT_FOUND,
} from '~/src/modules/User/Infrastructure/ApiCodes'
import {
  Body,
  Controller,
  ConflictException,
  Inject,
  HttpStatus,
  HttpCode,
  InternalServerErrorException,
  Get,
  Param,
  Post,
  UnauthorizedException,
  UnprocessableEntityException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common'

@Controller('users')
export class UserController {
  private readonly loggerService: LoggerServiceInterface

  constructor(
    @Inject(GET_USER_PROFILE_BY_USERNAME_QUERY_HANDLER)
    private readonly getUserProfileByUsernameQueryHandler: GetUserProfileByUsernameQueryHandler,
    @Inject(GET_CURRENT_USER_QUERY_HANDLER) private readonly getCurrentUserQueryHandler: GetCurrentUserQueryHandler,
    @Inject(CREATE_USER_PROFILE_COMMAND_HANDLER) private readonly createUserProfileCommandHandler: CreateUserProfileCommandHandler,
    @Inject(LOGGER_FACTORY) private readonly loggerFactory: LoggerFactoryInterface,
  ) {
    this.loggerService = loggerFactory.createLogger(UserController.name)
  }

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  async createProfile(@AccessToken() accessToken: JwtPayload, @Body() body: CreateUserProfileBodyDto) {
    const command = new CreateUserProfileCommand(accessToken.sub, body.username, body.name, body.requestedRole)

    const result = await this.createUserProfileCommandHandler.execute(command)

    if (result.success) {
      return
    }

    const error = result.error

    switch (error.id) {
      case CreateUserProfileCommandError.invalidUserIdId: {
        this.logInvalidUserId(accessToken, error)

        throw new InternalServerErrorException(error)
      }

      case CreateUserProfileCommandError.invalidInputId:
        throw new UnprocessableEntityException({
          code: CREATE_USER_PROFILE_INVALID_INPUT,
          message: error.message,
          errors: error.errors,
        })

      case CreateUserProfileCommandError.duplicatedDataId:
        throw new ConflictException({
          code: CREATE_USER_PROFILE_DUPLICATED_DATA,
          message: error.message,
          errors: error.errors,
        })

      case CreateUserProfileCommandError.userProfileAlreadyExistsId:
        throw new ConflictException({
          code: CREATE_USER_PROFILE_ALREADY_EXISTS,
          message: error.message,
        })

      default:
        throw new InternalServerErrorException(error)
    }
  }

  @Get('me')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async currentUser(@AccessToken() accessToken: JwtPayload) {
    const result = await this.getCurrentUserQueryHandler.execute(new GetCurrentUserQuery(accessToken.sub))

    if (result.success) {
      return result.value
    }

    const error = result.error

    switch (error.id) {
      case GetCurrentUserQueryError.invalidUserIdId: {
        this.logInvalidUserId(accessToken, error)

        throw new UnauthorizedException({
          code: UNAUTHORIZED_ACCESS,
          message: 'Unauthorized access',
        })
      }

      // The identity is authenticated but has not completed the onboarding yet
      case GetCurrentUserQueryError.userNotFoundId:
        throw new NotFoundException({
          code: GET_CURRENT_USER_USER_NOT_FOUND,
          message: error.message,
        })

      default:
        throw new InternalServerErrorException(error)
    }
  }

  @Get('profile/:username')
  @HttpCode(HttpStatus.OK)
  async userProfile(@Param('username') username: string) {
    const query = new GetUserProfileByUsernameQuery(username)

    const result = await this.getUserProfileByUsernameQueryHandler.execute(query)

    if (!result.success) {
      const errorId = result.error.id

      if (errorId === GetUserProfileByUsernameQueryError.invalidUsernameId) {
        throw new UnprocessableEntityException({
          code: GET_USER_PROFILE_BY_USERNAME_INVALID_USERNAME,
          message: result.error.message,
        })
      }

      if (errorId === GetUserProfileByUsernameQueryError.userNotFoundId) {
        throw new NotFoundException({
          code: GET_USER_PROFILE_BY_USERNAME_USER_NOT_FOUND,
          message: result.error.message,
        })
      }

      throw new InternalServerErrorException(result.error)
    }

    return result.value
  }

  private logInvalidUserId(accessToken: JwtPayload, error: Error) {
    this.loggerService.error('Critical error', error.stack, {
      reason: 'User ID was validated by AccessToken Guard but rejected by domain',
      userId: StringFormatter.formatSafe(accessToken.sub, 36),
      sessionId: StringFormatter.formatSafe(accessToken.sid, 36),
      expiresAt: StringFormatter.formatSafe(String(accessToken.exp), 36),
      error: error.message,
    })
  }
}
