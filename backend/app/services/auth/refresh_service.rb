require "digest"

module Auth
  class RefreshService
    Result = Struct.new(:success?, :user, :access_token, :refresh_token, :error_code, :error_message, :status, keyword_init: true)

    def self.call(raw_refresh_token:)
      new(raw_refresh_token: raw_refresh_token).call
    end

    def initialize(raw_refresh_token:)
      @raw_refresh_token = raw_refresh_token.to_s
    end

    def call
      return unauthorized if @raw_refresh_token.blank?

      digest = Digest::SHA256.hexdigest(@raw_refresh_token)
      token_record = RefreshToken.includes(:user).find_by(token_digest: digest)
      return unauthorized unless token_record&.active?

      user = token_record.user
      new_raw_refresh = SecureRandom.hex(48)

      ActiveRecord::Base.transaction do
        token_record.revoke!
        user.refresh_tokens.create!(
          token_digest: Digest::SHA256.hexdigest(new_raw_refresh),
          expires_at: 7.days.from_now
        )
      end

      Result.new(
        success?: true,
        user: user,
        access_token: JwtService.encode(user),
        refresh_token: new_raw_refresh,
        status: :ok
      )
    end

    private

    def unauthorized
      Result.new(
        success?: false,
        error_code: "invalid_refresh_token",
        error_message: "Refresh token is invalid or expired.",
        status: :unauthorized
      )
    end
  end
end
