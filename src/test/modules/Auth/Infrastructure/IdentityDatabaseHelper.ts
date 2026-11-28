import { EntityManager } from 'typeorm'
import { IdentityEntity, IdentityRawModel } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'

export class IdentityDatabaseHelper {
  constructor(private readonly entityManager: EntityManager) {}

  public async save(identities: Array<IdentityRawModel> | IdentityRawModel) {
    await this.entityManager.getRepository(IdentityEntity).save(identities as Array<IdentityRawModel>)
  }

  public async findById(id: string): Promise<IdentityRawModel | null> {
    return this.entityManager.getRepository(IdentityEntity).findOneBy({ id })
  }

  public async findByEmail(email: string): Promise<IdentityRawModel | null> {
    return this.entityManager.getRepository(IdentityEntity).findOneBy({ email })
  }

  public async update(id: string, dataToUpdate: Partial<IdentityRawModel>) {
    await this.entityManager.getRepository(IdentityEntity).update({ id }, dataToUpdate)
  }

  public async count(): Promise<number> {
    return this.entityManager.getRepository(IdentityEntity).count()
  }
}
