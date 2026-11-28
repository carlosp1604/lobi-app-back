import { randomBytes } from 'crypto'
import { VerificationTokenTokenHash } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenTokenHash'

export class VerificationTokenTokenHashMother {
  static valid(): VerificationTokenTokenHash {
    return VerificationTokenTokenHash.fromString('3Hq1p8Zr0mI2yPq3w9N4k7lT6uYcV0bX5sA1dE2fG3g=')
  }

  static random(): VerificationTokenTokenHash {
    const hash = randomBytes(32).toString('base64')
    return VerificationTokenTokenHash.fromString(hash)
  }
}
