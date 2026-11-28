import { DomainException } from '~/src/modules/Exception/Domain/DomainException'
import { ValidIdentityStatuses } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'

export class IdentityDomainException extends DomainException {
  public readonly __brand = 'IdentityDomainException' as const

  public static invalidIdentityStatusId = 'identity_domain_invalid_identity_status'

  private constructor(message: string, id: string) {
    super(message, id, IdentityDomainException.name)
  }

  public static invalidIdentityStatus(identityStatus: string) {
    const validStatusesList = Object.values(ValidIdentityStatuses)
      .map((status) => `- ${status}`)
      .join('\n')

    const message = [`${identityStatus} is not a valid Identity status. Must be one of the following:`, validStatusesList].join('\n')

    return new IdentityDomainException(message, this.invalidIdentityStatusId)
  }
}
