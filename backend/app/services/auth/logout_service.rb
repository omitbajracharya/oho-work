require "digest"

module Auth
  class LogoutService
    def self.call(raw_refresh_token:)
      return if raw_refresh_token.blank?

      digest = Digest::SHA256.hexdigest(raw_refresh_token.to_s)
      token_record = RefreshToken.find_by(token_digest: digest)
      token_record&.revoke!
    end
  end
end
