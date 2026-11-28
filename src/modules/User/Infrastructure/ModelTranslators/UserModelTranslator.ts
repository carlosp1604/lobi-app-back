import { User } from '~/src/modules/User/Domain/User'
import { UserName } from '~/src/modules/User/Domain/ValueObject/UserName'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { UserUsername } from '~/src/modules/User/Domain/ValueObject/UserUsername'
import { UserRawModel, UserRawModelWithRelations } from '~/src/modules/User/Infrastructure/Entities/user.entity'

export class UserModelTranslator {
  public static toDomain(rawModel: UserRawModelWithRelations): User {
    return new User(
      Identifier.create(rawModel.id),
      UserUsername.fromString(rawModel.username),
      UserName.fromString(rawModel.name),
      UserRole.fromString(rawModel.role),
      rawModel.user_upload_id ? Identifier.create(rawModel.user_upload_id) : null,
      rawModel.created_at,
      rawModel.updated_at,
      rawModel.deleted_at,
    )
  }

  public static toDatabase(domain: User): UserRawModel {
    return {
      id: domain.id.value,
      username: domain.username.value,
      name: domain.name.value,
      role: domain.role.value,
      user_upload_id: domain.userUploadId ? domain.userUploadId.value : null,
      created_at: domain.createdAt,
      updated_at: domain.updatedAt,
      deleted_at: domain.deletedAt,
    }
  }
}
