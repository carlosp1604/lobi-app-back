import { ValueObject } from '~/src/modules/Shared/Domain/ValueObject/ValueObject'
import { IdentityDomainException } from '~/src/modules/Auth/Domain/IdentityDomainException'

export enum ValidIdentityStatuses {
  ACTIVE = 'active',
  DEACTIVATED = 'deactivated',
}

export class IdentityStatus extends ValueObject<ValidIdentityStatuses> {
  private __identityStatusBrand: void

  private constructor(value: ValidIdentityStatuses) {
    super(value)

    if (!IdentityStatus.isValidIdentityStatus(value)) {
      throw IdentityDomainException.invalidIdentityStatus(value)
    }
  }

  static active(): IdentityStatus {
    return new IdentityStatus(ValidIdentityStatuses.ACTIVE)
  }

  static deactivated(): IdentityStatus {
    return new IdentityStatus(ValidIdentityStatuses.DEACTIVATED)
  }

  static fromString(value: string): IdentityStatus {
    return new IdentityStatus(value as ValidIdentityStatuses)
  }

  private static isValidIdentityStatus(value: string): boolean {
    return Object.values(ValidIdentityStatuses).includes(value as ValidIdentityStatuses)
  }
}
