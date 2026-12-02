module Api
  module V1
    class CommentsController < ApplicationController
      def create
        task = Task.find(params[:task_id])
        authorize task, :comment?

        comment = task.comments.create!(body: params.require(:comment).require(:body), user: current_user)
        render json: { comment: CommentBlueprint.render_as_hash(comment) }, status: :created
      end
    end
  end
end
