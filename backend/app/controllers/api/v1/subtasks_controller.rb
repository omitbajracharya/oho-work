module Api
  module V1
    class SubtasksController < ApplicationController
      def create
        task = Task.find(params[:task_id])
        authorize task, :subtasks?

        subtask = task.subtasks.create!(subtask_params)
        render json: { subtask: SubtaskBlueprint.render_as_hash(subtask) }, status: :created
      end

      def update
        subtask = Subtask.find(params[:id])
        authorize subtask.task, :subtasks?

        subtask.update!(subtask_params)
        render json: { subtask: SubtaskBlueprint.render_as_hash(subtask) }, status: :ok
      end

      def destroy
        subtask = Subtask.find(params[:id])
        authorize subtask.task, :subtasks?

        subtask.destroy!
        head :no_content
      end

      private

      def subtask_params
        params.require(:subtask).permit(:title, :completed)
      end
    end
  end
end
