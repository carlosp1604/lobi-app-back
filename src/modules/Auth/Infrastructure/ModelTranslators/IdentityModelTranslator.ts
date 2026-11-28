import { Identity } from '~/src/modules/Auth/Domain/Identity'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentityRawModel } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'

export class IdentityModelTranslator {
  public static toDomain(raw: IdentityRawModel): Identity {
    return Identity.reconstitute(
      Identifier.create(raw.id),
      EmailAddress.fromString(raw.email),
      IdentityStatus.fromString(raw.status),
      raw.email_verified_at,
      raw.created_at,
      raw.updated_at,
    )
  }

  public static toDatabase(domain: Identity): IdentityRawModel {
    return {
      id: domain.id.value,
      email: domain.email.value,
      status: domain.status.value,
      email_verified_at: domain.emailVerifiedAt,
      created_at: domain.createdAt,
      updated_at: domain.updatedAt,
    }
  }
}
