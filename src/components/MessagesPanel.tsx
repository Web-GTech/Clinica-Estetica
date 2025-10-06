import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Send, Mail } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Message {
  id: string;
  from_user_id: string;
  to_role: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
  profiles: {
    full_name: string;
    role: string;
  };
}

const MessagesPanel = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [showNewMessage, setShowNewMessage] = useState(false);
  const [newMessage, setNewMessage] = useState({
    to_role: "recepcionista" as "recepcionista" | "medicacao" | "doutor",
    subject: "",
    message: "",
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchMessages();
    
    const channel = supabase
      .channel('messages-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        fetchMessages();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchMessages = async () => {
    const user = await supabase.auth.getUser();
    
    if (!user.data.user) return;
    
    const { data: userRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.data.user.id)
      .single();

    const { data } = await supabase
      .from("messages")
      .select(`
        *,
        profiles!messages_from_user_id_fkey (full_name, role)
      `)
      .or(`to_role.eq.${userRole?.role},from_user_id.eq.${user.data.user.id}`)
      .order("created_at", { ascending: false });

    setMessages(data as any || []);
  };

  const sendMessage = async () => {
    try {
      const user = await supabase.auth.getUser();
      
      if (!user.data.user) {
        toast({
          title: "Erro",
          description: "Você precisa estar autenticado para enviar mensagens",
          variant: "destructive",
        });
        return;
      }

      const { error: messageError } = await supabase.from("messages").insert({
        from_user_id: user.data.user.id,
        to_role: newMessage.to_role,
        subject: newMessage.subject,
        message: newMessage.message,
      });

      if (messageError) throw messageError;

      const { error: notifError } = await supabase.from("notifications").insert({
        role: newMessage.to_role,
        title: `Nova mensagem: ${newMessage.subject}`,
        message: `Você recebeu uma nova mensagem`,
        type: "info",
      });

      if (notifError) console.error("Erro ao criar notificação:", notifError);

      toast({ title: "Mensagem enviada!" });
      setNewMessage({ to_role: "recepcionista", subject: "", message: "" });
      setShowNewMessage(false);
      fetchMessages();
    } catch (error: any) {
      toast({
        title: "Erro ao enviar mensagem",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const markAsRead = async (id: string) => {
    await supabase.from("messages").update({ is_read: true }).eq("id", id);
    fetchMessages();
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Mensagens entre Setores
          </CardTitle>
          <Button size="sm" onClick={() => setShowNewMessage(!showNewMessage)} className="bg-primary rounded-xl">
            <Send className="h-4 w-4 mr-2" />
            Nova Mensagem
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {showNewMessage && (
          <Card className="bg-muted/50 rounded-xl">
            <CardContent className="pt-6 space-y-4">
              <div>
                <Label>Para (Setor) *</Label>
                <Select value={newMessage.to_role} onValueChange={(value: any) => setNewMessage({ ...newMessage, to_role: value })}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recepcionista">Recepção</SelectItem>
                    <SelectItem value="medicacao">Medicação</SelectItem>
                    <SelectItem value="doutor">Doutor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Assunto *</Label>
                <Input value={newMessage.subject} onChange={(e) => setNewMessage({ ...newMessage, subject: e.target.value })} className="rounded-xl" />
              </div>
              <div>
                <Label>Mensagem *</Label>
                <Textarea value={newMessage.message} onChange={(e) => setNewMessage({ ...newMessage, message: e.target.value })} className="rounded-xl min-h-[100px]" />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowNewMessage(false)} className="rounded-xl">
                  Cancelar
                </Button>
                <Button onClick={sendMessage} disabled={!newMessage.subject || !newMessage.message} className="bg-gradient-to-r from-primary to-secondary rounded-xl">
                  <Send className="h-4 w-4 mr-2" />
                  Enviar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {messages.length === 0 ? (
          <div className="text-center py-8">
            <Mail className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhuma mensagem</p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <Card
                key={msg.id}
                className={`rounded-xl cursor-pointer transition-all ${!msg.is_read ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
                onClick={() => !msg.is_read && markAsRead(msg.id)}
              >
                <CardContent className="pt-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-semibold">{msg.subject}</h4>
                      <p className="text-sm text-muted-foreground">
                        De: {msg.profiles?.full_name} ({msg.profiles?.role})
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {!msg.is_read && <Badge variant="default">Nova</Badge>}
                      <p className="text-xs text-muted-foreground">{format(new Date(msg.created_at), "dd/MM HH:mm", { locale: ptBR })}</p>
                    </div>
                  </div>
                  <p className="text-sm">{msg.message}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MessagesPanel;
