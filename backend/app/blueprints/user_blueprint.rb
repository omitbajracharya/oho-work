class UserBlueprint < Blueprinter::Base
  identifier :id
  fields :name, :email, :role

  view :with_permissions do
    field :permissions do |user|
      user.permission_keys.to_a.sort
    end
  end
end
