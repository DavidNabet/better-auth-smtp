import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

const statements = {
  ...defaultStatements,
  comments: ["create-comment", "toggle-hide", "delete-comment"],
  topics: ["create-topic", "view-topic", "delete-topic"],
  apps: ["apps-create", "apps-list", "apps-update", "apps-delete"],
} as const;

const ac = createAccessControl(statements);

const USER = ac.newRole({
  user: ["update", "set-password"],
  comments: ["create-comment"],
  apps: ["apps-list"],
});

const MEMBER = ac.newRole({
  user: ["update", "set-password", "get"],
  comments: ["create-comment", "toggle-hide"],
  apps: ["apps-list"],
});

const ADMIN = ac.newRole({
  comments: ["create-comment", "toggle-hide", "delete-comment"],
  apps: ["apps-list"],
  user: ["update", "set-password", "ban", "get"],
});

const OWNER = ac.newRole({
  user: ["update", "set-password", "ban", "get"],
  comments: ["create-comment", "toggle-hide", "delete-comment"],
  apps: ["apps-create", "apps-list", "apps-update", "apps-delete"],
});

const SUPER_ADMIN = ac.newRole({
  ...adminAc.statements,
  comments: ["create-comment", "toggle-hide", "delete-comment"],
  apps: ["apps-create", "apps-update", "apps-list", "apps-delete"],
});

export { ADMIN, ac, MEMBER, OWNER, SUPER_ADMIN, statements, USER };
