import { EntityManager } from 'typeorm'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { CurrentUserFinderInterface } from '~/src/modules/User/Application/GetCurrentUser/CurrentUserFinderInterface'
import {
  CurrentUserReadModel,
  CurrentUserWithoutImageUrlReadModel,
} from '~/src/modules/User/Application/ReadModel/CurrentUserReadModel'

export class PostgreSqlCurrentUserFinder implements CurrentUserFinderInterface {
  constructor(private readonly entityManager: EntityManager) {}

  /**
   * Finds the data the client needs about the authenticated user
   * @param userId User ID (the same one as its Identity)
   * @returns CurrentUserReadModel if the user has completed the onboarding, otherwise null
   */
  public async findById(userId: Identifier): Promise<CurrentUserReadModel | null> {
    const rawResult = await this.entityManager.query<Array<CurrentUserWithoutImageUrlReadModel>>(
      `
        SELECT
          u.id,
          u.name,
          u.username,
          u.role
        FROM users u
        WHERE u.id = $1 AND u.deleted_at IS NULL
      `,
      [userId.value],
    )

    if (!rawResult || rawResult.length === 0) {
      return null
    }

    return {
      ...rawResult[0],
      // TODO: Add imageUrl when uploads are supported
      image_url: null,
    }
  }
}
