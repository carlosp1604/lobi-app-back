import fc from 'fast-check'
import { VerificationTokenTokenHash } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenTokenHash'
import { VerificationTokenDomainException } from '~/src/modules/Auth/Domain/VerificationTokenDomainException'
import { VerificationTokenTokenHashMother } from '~/src/test/mothers/VerificationTokenTokenHashMother'
import { HASH_REGEX } from '~/src/modules/Shared/Domain/ValueObject/HashValueObject'

const validValues = fc.stringMatching(HASH_REGEX)

const invalidCases: Array<string> = [
  '',
  '   ',
  'abc',
  'a'.repeat(44),
  'a'.repeat(45),
  '**not-base64**',
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8FhVG0aUoUsvhj5kLVJk0r8O.3/0Fe',
]

describe('VerificationTokenTokenHash', () => {
  it('should not throw error when VerificationToken token hash is valid', () => {
    fc.assert(
      fc.property(validValues, (tokenHash) => {
        expect(() => VerificationTokenTokenHash.fromString(tokenHash)).not.toThrow()
      }),
    )
  })

  it.each(invalidCases)('should throw error when VerificationToken token hash is not valid: "%s"', (tokenHash) => {
    expect(() => VerificationTokenTokenHash.fromString(tokenHash)).toThrow(VerificationTokenDomainException.invalidTokenHash())
  })

  it('should store the correct value', () => {
    const validValue = VerificationTokenTokenHashMother.valid().value
    const verificationTokenTokenHashValueObject = VerificationTokenTokenHash.fromString(validValue)

    expect(verificationTokenTokenHashValueObject.value).toBe(validValue)
  })
})
