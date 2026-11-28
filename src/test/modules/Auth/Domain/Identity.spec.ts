import { Identity } from '~/src/modules/Auth/Domain/Identity'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentityTestBuilder } from '~/src/test/modules/Auth/Domain/IdentityTestBuilder'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { EmailAddressMother } from '~/src/test/mothers/Domain/Shared/EmailAddressMother'

describe('Identity', () => {
  describe('create', () => {
    it('should create an active Identity whose email is verified at creation time', () => {
      const now = new Date('2026-11-28T10:00:00.000Z')
      const id = IdentifierMother.valid()
      const email = EmailAddressMother.valid()

      const identity = Identity.create(id, email, now)

      expect(identity.id.equals(id)).toBe(true)
      expect(identity.email.equals(email)).toBe(true)
      expect(identity.status.equals(IdentityStatus.active())).toBe(true)
      expect(identity.emailVerifiedAt).toEqual(now)
      expect(identity.createdAt).toEqual(now)
      expect(identity.updatedAt).toEqual(now)
    })
  })

  describe('isActive', () => {
    it('should return true when the Identity is active', () => {
      const identity = new IdentityTestBuilder().withStatus(IdentityStatus.active()).build()

      expect(identity.isActive()).toBe(true)
    })

    it('should return false when the Identity is deactivated', () => {
      const identity = new IdentityTestBuilder().withStatus(IdentityStatus.deactivated()).build()

      expect(identity.isActive()).toBe(false)
    })
  })
})
