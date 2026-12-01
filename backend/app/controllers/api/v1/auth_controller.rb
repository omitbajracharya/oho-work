module Api
  module V1
    class AuthController < ApplicationController
      skip_before_action :authenticate_user!, only: %i[login refresh logout]

      def login
        result = Auth::LoginService.call(email: params[:email], password: params[:password])
        unless result.success?
          return render_error(code: result.error_code, message: result.error_message, status: result.status)
        end

        render json: {
          access_token: result.access_token,
          refresh_token: result.refresh_token,
          user: UserBlueprint.render_as_hash(result.user, view: :with_permissions)
        }, status: :ok
      end

      def refresh
        result = Auth::RefreshService.call(raw_refresh_token: params[:refresh_token])
        unless result.success?
          return render_error(code: result.error_code, message: result.error_message, status: result.status)
        end

        render json: {
          access_token: result.access_token,
          refresh_token: result.refresh_token,
          user: UserBlueprint.render_as_hash(result.user, view: :with_permissions)
        }, status: :ok
      end

      def logout
        Auth::LogoutService.call(raw_refresh_token: params[:refresh_token])
        head :no_content
      end

      def me
        render json: {
          user: UserBlueprint.render_as_hash(current_user, view: :with_permissions)
        }, status: :ok
      end
    end
  end
end
