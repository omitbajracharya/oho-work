Rails.application.routes.draw do
  mount Rswag::Ui::Engine => "/api-docs"
  mount Rswag::Api::Engine => "/api-docs"

  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      post "auth/login",   to: "auth#login"
      post "auth/refresh", to: "auth#refresh"
      post "auth/logout",  to: "auth#logout"
      get  "auth/me",      to: "auth#me"

      get   "permissions", to: "permissions#index"
      patch "permissions", to: "permissions#bulk_update"

      resources :projects, only: %i[index show create update] do
        member do
          patch  :archive
          post   "members",          to: "projects#add_member"
          delete "members/:user_id", to: "projects#remove_member"
        end
      end
    end
  end
end
