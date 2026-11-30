export interface Role {
  _id: string;
  name: string;
  color: number;
  permissions: number;
  position: number;
  userCount?: number;
}
