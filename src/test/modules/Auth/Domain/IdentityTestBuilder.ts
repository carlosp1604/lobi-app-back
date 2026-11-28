import { Identity } from '~/src/modules/Auth/Domain/Identity'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { EmailAddressMother } from '~/src/test/mothers/Domain/Shared/EmailAddressMother'

export class IdentityTestBuilder {
  private _id = IdentifierMother.valid()
  private _email = EmailAddressMother.random()
  private _status = IdentityStatus.active()
  private _emailVerifiedAt = new Date()
  private _createdAt = new Date()
  private _updatedAt = new Date()

  withId(identityId: Identifier) {
    this._id = identityId
    return this
  }

  withEmail(email: EmailAddress) {
    this._email = email
    return this
  }

  withStatus(status: IdentityStatus) {
    this._status = status
    return this
  }

  withEmailVerifiedAt(date: Date) {
    this._emailVerifiedAt = date
    return this
  }

  withCreatedAt(date: Date) {
    this._createdAt = date
    return this
  }

  withUpdatedAt(date: Date) {
    this._updatedAt = date
    return this
  }

  build(): Identity {
    return Identity.reconstitute(this._id, this._email, this._status, this._emailVerifiedAt, this._createdAt, this._updatedAt)
  }
}
