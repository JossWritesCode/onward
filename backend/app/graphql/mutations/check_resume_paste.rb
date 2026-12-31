module Mutations
  # Saves nothing. It's a mutation so the paste comes back with the same kind
  # of errors as the other paste boxes, and so the answer is never cached.
  class CheckResumePaste < BaseMutation
    description "Reads JSON pasted over an existing resume, and returns the content it would have. Nothing is saved: send the content to updateResume to keep it. If it can't be read, the error says where it broke."

    argument :id, ID, required: true, description: "The resume the paste would replace."
    argument :text, String, required: true

    field :content, GraphQL::Types::JSON, null: true, description: "The checked content, or null if the paste can't be used."
    field :filled_fields, [ String ], null: false,
      description: "Contact fields the paste left blank that kept this resume's saved values."
    field :errors, [ Types::UserErrorType ], null: false

    def resolve(id:, text:)
      resume = current_user!.resumes.find(id)
      content, problems, filled = Resume.content_from_paste(text, contact_from: resume.content)
      { content:, filled_fields: filled, errors: problems.map { |message| { field: "text", message: } } }
    end
  end
end
