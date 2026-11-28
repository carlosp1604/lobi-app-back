import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'

/**
 * Represents who can authenticate in the system. It shares its ID with the User of the User bounded context,
 * but it knows nothing about it (profile data such as username or name belongs to User)
 */
export class Identity {
  private constructor(
    public readonly id: Identifier,
    public readonly email: EmailAddress,
    private _status: IdentityStatus,
    public readonly emailVerifiedAt: Date,
    public readonly createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public get status(): IdentityStatus {
    return this._status
  }

  public get updatedAt(): Date {
    return this._updatedAt
  }

  /**
   * An Identity can only be registered once the email has been verified (RN-01), so it is born active and verified
   */
  public static create(id: Identifier, email: EmailAddress, now: Date): Identity {
    return new Identity(id, email, IdentityStatus.active(), now, now, now)
  }

  public static reconstitute(
    id: Identifier,
    email: EmailAddress,
    status: IdentityStatus,
    emailVerifiedAt: Date,
    createdAt: Date,
    updatedAt: Date,
  ): Identity {
    return new Identity(id, email, status, emailVerifiedAt, createdAt, updatedAt)
  }

  public isActive(): boolean {
    return this._status.equals(IdentityStatus.active())
  }
}
