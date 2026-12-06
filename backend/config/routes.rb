Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check
  root to: proc { [200, { "Content-Type" => "application/json" }, ['{"status":"ok","service":"oho-work-api"}']] }
  mount ActionCable.server => "/cable"

  mount Rswag::Ui::Engine => "/api-docs"
  mount Rswag::Api::Engine => "/api-docs"

  namespace :api do
    namespace :v1 do
      post "auth/login",   to: "auth#login"
      post "auth/refresh", to: "auth#refresh"
      post "auth/logout",  to: "auth#logout"
      get  "auth/me",      to: "auth#me"
      post "auth/change_password", to: "auth#change_password"

      get "dashboard", to: "dashboard#show"

      get   "permissions", to: "permissions#index"
      patch "permissions", to: "permissions#update"

      resources :roles, only: %i[index create destroy]
      resources :users, only: %i[index create update destroy]

      resources :projects, only: %i[index show create update destroy] do
        member do
          patch  :archive
          post   "members",          to: "projects#add_member"
          delete "members/:user_id", to: "projects#remove_member"
        end
        get  "board", to: "tasks#board"
        post "tasks", to: "tasks#create"
      end

      resources :tasks, only: %i[show update destroy] do
        member do
          patch :move
        end
        resources :subtasks,  only: %i[create]
        resources :comments,  only: %i[create]
        resources :time_logs, only: %i[create]
      end

      resources :subtasks, only: %i[update destroy]

      resources :daily_updates, only: %i[index create update] do
        collection do
          get :pending
        end
      end

      resources :timesheets, only: %i[index show create] do
        member do
          patch :submit
          patch :approve
          patch :reject
        end
      end
    end
  end
end