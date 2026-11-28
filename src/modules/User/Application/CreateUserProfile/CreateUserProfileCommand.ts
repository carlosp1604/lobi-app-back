export class CreateUserProfileCommand {
  constructor(
    public readonly userId: string,
    public readonly username: string,
    public readonly name: string,
    public readonly requestedRole: string,
  ) {}
}
