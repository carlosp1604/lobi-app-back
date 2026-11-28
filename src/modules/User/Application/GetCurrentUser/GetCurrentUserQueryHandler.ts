import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { Result, success, fail } from '~/src/modules/Shared/Domain/Result'
import { GetCurrentUserQuery } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQuery'
import { GetCurrentUserQueryError } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryError'
import { CurrentUserFinderInterface } from '~/src/modules/User/Application/GetCurrentUser/CurrentUserFinderInterface'
import { GetCurrentUserQueryResponseDto } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryResponseDto'
import { GetCurrentUserQueryResponseDtoTranslator } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryResponseDtoTranslator'

export class GetCurrentUserQueryHandler {
  constructor(private readonly currentUserFinder: CurrentUserFinderInterface) {}

  async execute(query: GetCurrentUserQuery): Promise<Result<GetCurrentUserQueryResponseDto, GetCurrentUserQueryError>> {
    const userIdResult = Identifier.safeCreate(query.userId)

    if (!userIdResult.success) {
      return fail(GetCurrentUserQueryError.invalidUserId(userIdResult.error.message))
    }

    const data = await this.currentUserFinder.findById(userIdResult.value)

    if (!data) {
      return fail(GetCurrentUserQueryError.userNotFound())
    }

    return success(new GetCurrentUserQueryResponseDtoTranslator().translate(data))
  }
}
