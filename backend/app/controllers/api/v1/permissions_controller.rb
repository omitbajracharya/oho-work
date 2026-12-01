module Api
  module V1
    class PermissionsController < ApplicationController
      def index
        authorize Permission

        permissions = Permission.includes(:role_permissions).order(:module_name, :name)
        data = permissions.map do |perm|
          role_map = perm.role_permissions.each_with_object({}) do |rp, hash|
            hash[rp.role] = rp.allowed
          end

          {
            id: perm.id,
            key: perm.key,
            name: perm.name,
            module_name: perm.module_name,
            roles: role_map
          }
        end

        render json: { roles: User.roles.keys, permissions: data }, status: :ok
      end

      def bulk_update
        authorize Permission, :update?

        updates = params.require(:updates)
        ActiveRecord::Base.transaction do
          updates.each do |item|
            rp = RolePermission.find_or_initialize_by(
              permission_id: item[:permission_id],
              role: item[:role]
            )
            rp.update!(allowed: ActiveModel::Type::Boolean.new.cast(item[:allowed]))
          end
        end

        render json: { message: "Permissions updated successfully." }, status: :ok
      end
    end
  end
end
