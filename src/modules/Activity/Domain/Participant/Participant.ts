import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'

export class Participant {
  private constructor(
    public readonly id: Identifier,
    private readonly isDeleted: boolean,
  ) {}

  public static reconstitute(id: Identifier, deleteAt: Date | null) {
    return new Participant(id, deleteAt !== null)
  }

  public isActive(): boolean {
    return !this.isDeleted
  }
}
