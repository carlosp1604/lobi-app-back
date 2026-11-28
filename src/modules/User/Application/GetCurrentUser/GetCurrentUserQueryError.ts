export class GetCurrentUserQueryError extends Error {
  public readonly __brand = 'GetCurrentUserQueryError' as const

  public readonly id: string
  public readonly name: string

  public static invalidUserIdId = 'get_current_user_query_invalid_user_id'
  public static userNotFoundId = 'get_current_user_query_user_not_found'

  private constructor(message: string, id: string) {
    super(message)
    this.id = id
    this.name = GetCurrentUserQueryError.name
  }

  public static invalidUserId(domainError: string) {
    return new GetCurrentUserQueryError(domainError, this.invalidUserIdId)
  }

  public static userNotFound() {
    return new GetCurrentUserQueryError('The authenticated identity has no user profile yet', this.userNotFoundId)
  }
}
