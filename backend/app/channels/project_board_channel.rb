class ProjectBoardChannel < ApplicationCable::Channel
  def subscribed
    project = Project.find_by(id: params[:project_id])
    return reject unless project

    allowed = current_user.can?("projects.view_all") ||
              project.project_members.exists?(user_id: current_user.id)
    return reject unless allowed

    stream_for project
  end
end