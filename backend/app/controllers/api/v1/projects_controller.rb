module Api
  module V1
    class ProjectsController < ApplicationController
      before_action :set_project, only: %i[show update archive add_member remove_member]

      def index
        projects = policy_scope(Project).includes(:members).order(created_at: :desc)
        projects = projects.active unless params[:include_archived] == "true"

        render json: { projects: ProjectBlueprint.render_as_hash(projects) }, status: :ok
      end

      def show
        authorize @project
        render json: { project: ProjectBlueprint.render_as_hash(@project, view: :detailed) }, status: :ok
      end

      def create
        project = Project.new(project_params)
        authorize project

        ActiveRecord::Base.transaction do
          project.save!
          project.project_members.find_or_create_by!(user: current_user)
        end

        render json: { project: ProjectBlueprint.render_as_hash(project, view: :detailed) }, status: :created
      end

      def update
        authorize @project
        @project.update!(project_params)
        render json: { project: ProjectBlueprint.render_as_hash(@project, view: :detailed) }, status: :ok
      end

      def archive
        authorize @project, :archive?
        @project.update!(archived: !@project.archived)
        render json: { project: ProjectBlueprint.render_as_hash(@project) }, status: :ok
      end

      def add_member
        authorize @project, :manage_members?
        user = User.find(params.require(:user_id))
        @project.project_members.create!(user: user)
        render json: { members: UserBlueprint.render_as_hash(@project.members.reload) }, status: :created
      end

      def remove_member
        authorize @project, :manage_members?
        member = @project.project_members.find_by!(user_id: params[:user_id])
        member.destroy!
        head :no_content
      end

      private

      def set_project
        @project = Project.includes(:workflow_columns, :members).find(params[:id])
      end

      def project_params
        params.require(:project).permit(:name, :key, :description)
      end
    end
  end
end
