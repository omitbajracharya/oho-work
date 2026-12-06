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

      def change_password
        current_pw = params[:current_password].to_s
        new_pw = params[:new_password].to_s
        confirm_pw = params[:new_password_confirmation].to_s

        if current_pw.blank? || !current_user.authenticate(current_pw)
          return render_error(
            code: "invalid_current_password",
            message: "Current password is incorrect.",
            status: :unprocessable_entity
          )
        end

        if new_pw.length < 8
          return render_error(
            code: "weak_password",
            message: "New password must be at least 8 characters.",
            status: :unprocessable_entity
          )
        end

        if new_pw != confirm_pw
          return render_error(
            code: "password_mismatch",
            message: "New password confirmation does not match.",
            status: :unprocessable_entity
          )
        end

        current_user.update!(password: new_pw, password_confirmation: confirm_pw)
        render json: { message: "Password updated successfully." }, status: :ok
      end
    end
  end
end