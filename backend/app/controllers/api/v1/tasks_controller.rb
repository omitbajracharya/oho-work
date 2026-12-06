module Api
  module V1
    class TasksController < ApplicationController
      before_action :set_project, only: %i[board create]
      before_action :set_task, only: %i[show update destroy move]

      def board
        authorize @project, :show?

        columns = @project.workflow_columns.includes(tasks: %i[assignee creator subtasks])
        board_data = columns.map do |col|
          {
            id: col.id,
            name: col.name,
            position: col.position,
            wip_limit: col.wip_limit,
            tasks: TaskBlueprint.render_as_hash(col.tasks)
          }
        end

        render json: {
          project: ProjectBlueprint.render_as_hash(@project),
          columns: board_data
        }, status: :ok
      end

      def show
        authorize @task
        render json: { task: TaskBlueprint.render_as_hash(@task, view: :detailed) }, status: :ok
      end

      def create
        authorize @project, :show?
        authorize Task

        column = if task_params[:workflow_column_id].present?
                   @project.workflow_columns.find(task_params[:workflow_column_id])
                 else
                   @project.workflow_columns.first!
                 end

        task = nil
        @project.with_lock do
          @project.increment!(:tasks_sequence)
          task = @project.tasks.create!(
            task_params.merge(
              workflow_column: column,
              creator: current_user,
              key: "#{@project.key}-#{@project.tasks_sequence}",
              position: column.tasks.count
            )
          )
        end

        RealtimeBroadcaster.board_event(@project, event: "task_created", task_id: task.id, actor: current_user)
        if task.assignee.present? && task.assignee.id != current_user.id
          RealtimeBroadcaster.notify_user(
            task.assignee,
            title: "New Task Assigned (#{task.key})",
            message: "#{current_user.name} assigned \"#{task.title}\" to you.",
            category: "task"
          )
        end

        render json: { task: TaskBlueprint.render_as_hash(task, view: :detailed) }, status: :created
      end

      def update
        authorize @task
        previous_assignee_id = @task.assignee_id
        previous_column_id = @task.workflow_column_id
        @task.update!(task_params)
        @task.reload

        RealtimeBroadcaster.board_event(@task.project, event: "task_updated", task_id: @task.id, actor: current_user)

        if @task.assignee.present? && @task.assignee_id != current_user.id
          if @task.assignee_id != previous_assignee_id
            RealtimeBroadcaster.notify_user(
              @task.assignee,
              title: "Task Assigned (#{@task.key})",
              message: "#{current_user.name} assigned \"#{@task.title}\" to you.",
              category: "task"
            )
          elsif @task.workflow_column_id != previous_column_id
            RealtimeBroadcaster.notify_user(
              @task.assignee,
              title: "Task Moved (#{@task.key})",
              message: "#{current_user.name} moved \"#{@task.title}\" to #{@task.workflow_column.name}.",
              category: "task"
            )
          end
        end

        render json: { task: TaskBlueprint.render_as_hash(@task, view: :detailed) }, status: :ok
      end

      def destroy
        authorize @task
        project = @task.project
        task_id = @task.id
        @task.destroy!
        RealtimeBroadcaster.board_event(project, event: "task_deleted", task_id: task_id, actor: current_user)
        head :no_content
      end

      def move
        authorize @task, :move?

        target_column = @task.project.workflow_columns.find(params.require(:workflow_column_id))
        target_position = params.fetch(:position, 0).to_i
        old_column = @task.workflow_column

        ActiveRecord::Base.transaction do
          @task.update!(workflow_column: target_column)

          siblings = target_column.tasks.where.not(id: @task.id).order(:position, :updated_at).to_a
          clamped_pos = target_position.clamp(0, siblings.length)
          siblings.insert(clamped_pos, @task)

          siblings.each_with_index do |t, idx|
            t.update_column(:position, idx) if t.position != idx
          end

          if old_column.id != target_column.id
            old_column.tasks.order(:position, :updated_at).each_with_index do |t, idx|
              t.update_column(:position, idx) if t.position != idx
            end
          end
        end

        @task.reload
        RealtimeBroadcaster.board_event(@task.project, event: "task_moved", task_id: @task.id, actor: current_user)
        if old_column.id != target_column.id && @task.assignee.present? && @task.assignee_id != current_user.id
          RealtimeBroadcaster.notify_user(
            @task.assignee,
            title: "Task Moved (#{@task.key})",
            message: "#{current_user.name} moved \"#{@task.title}\" to #{target_column.name}.",
            category: "task"
          )
        end

        render json: { task: TaskBlueprint.render_as_hash(@task) }, status: :ok
      end

      private

      def set_project
        @project = Project.find(params[:project_id])
      end

      def set_task
        param = params[:id].to_s
        @task = if param.match?(/\A\d+\z/)
                  Task.find(param)
                else
                  Task.find_by!(key: param.upcase)
                end
      end

      def task_params
        params.require(:task).permit(:title, :description, :priority, :due_date, :assignee_id, :workflow_column_id)
      end
    end
  end
end