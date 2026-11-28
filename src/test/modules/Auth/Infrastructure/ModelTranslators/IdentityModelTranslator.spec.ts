import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentityTestBuilder } from '~/src/test/modules/Auth/Domain/IdentityTestBuilder'
import { IdentityDomainException } from '~/src/modules/Auth/Domain/IdentityDomainException'
import { makeRawIdentity } from '~/src/test/modules/Auth/Infrastructure/IdentityRawTestMaker'
import { IdentityModelTranslator } from '~/src/modules/Auth/Infrastructure/ModelTranslators/IdentityModelTranslator'

describe('IdentityModelTranslator', () => {
  const now = new Date('2026-11-28T10:00:00.000Z')

  describe('toDomain', () => {
    it('should translate the raw model into an Identity', () => {
      const raw = makeRawIdentity({
        status: IdentityStatus.deactivated().value,
        email_verified_at: now,
        created_at: now,
        updated_at: now,
      })

      const identity = IdentityModelTranslator.toDomain(raw)

      expect(identity.id.value).toBe(raw.id)
      expect(identity.email.value).toBe(raw.email)
      expect(identity.status.equals(IdentityStatus.deactivated())).toBe(true)
      expect(identity.emailVerifiedAt).toEqual(now)
      expect(identity.createdAt).toEqual(now)
      expect(identity.updatedAt).toEqual(now)
    })

    it('should propagate errors from value objects', () => {
      const raw = makeRawIdentity({ status: 'unknown' })

      expect(() => IdentityModelTranslator.toDomain(raw)).toThrow(IdentityDomainException.invalidIdentityStatus('unknown'))
    })
  })

  describe('toDatabase', () => {
    it('should translate an Identity into its raw model', () => {
      const identity = new IdentityTestBuilder().withEmailVerifiedAt(now).withCreatedAt(now).withUpdatedAt(now).build()

      expect(IdentityModelTranslator.toDatabase(identity)).toEqual({
        id: identity.id.value,
        email: identity.email.value,
        status: identity.status.value,
        email_verified_at: now,
        created_at: now,
        updated_at: now,
      })
    })
  })
})
