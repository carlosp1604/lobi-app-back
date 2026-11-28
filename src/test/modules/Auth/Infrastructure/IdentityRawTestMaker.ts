import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentityRawModel } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { EmailAddressMother } from '~/src/test/mothers/Domain/Shared/EmailAddressMother'

export const makeRawIdentity = (overrides: Partial<IdentityRawModel> = {}): IdentityRawModel => {
  return {
    id: overrides.id ?? IdentifierMother.valid().value,
    email: overrides.email ?? EmailAddressMother.random().value,
    status: overrides.status ?? IdentityStatus.active().value,
    email_verified_at: overrides.email_verified_at ?? new Date(),
    created_at: overrides.created_at ?? new Date(),
    updated_at: overrides.updated_at ?? new Date(),
  }
}
