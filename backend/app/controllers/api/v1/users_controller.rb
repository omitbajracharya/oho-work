module Api
  module V1
    class UsersController < ApplicationController
      def index
        users = User.order(:name)
        users = users.where(role: params[:role]) if params[:role].present? && User.roles.key?(params[:role])
        render json: { users: UserBlueprint.render_as_hash(users) }, status: :ok
      end
    end
  end
end
