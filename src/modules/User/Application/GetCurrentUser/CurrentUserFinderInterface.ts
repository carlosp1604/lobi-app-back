import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { CurrentUserReadModel } from '~/src/modules/User/Application/ReadModel/CurrentUserReadModel'

export interface CurrentUserFinderInterface {
  /**
   * Finds the data the client needs about the authenticated user
   * @param userId User ID (the same one as its Identity)
   * @returns CurrentUserReadModel if the user has completed the onboarding, otherwise null
   */
  findById(userId: Identifier): Promise<CurrentUserReadModel | null>
}
