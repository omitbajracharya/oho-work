module ApplicationCable
  class Connection < ActionCable::Connection::Base
    identified_by :current_user

    def connect
      self.current_user = find_verified_user
    end

    private

    def find_verified_user
      raw_token = request.params[:token].presence ||
                  request.headers["Authorization"]&.split(" ")&.last
      reject_unauthorized_connection if raw_token.blank?

      payload = Auth::JwtService.decode(raw_token)
      user = User.find_by(id: payload[:sub])
      reject_unauthorized_connection unless user

      user
    rescue JWT::DecodeError
      reject_unauthorized_connection
    end
  end
end